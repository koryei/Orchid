/**
 * Retrying, abortable, origin-locked HTTP transport of the LetMC SDK.
 *
 * The package keeps only its endpoint table and its typed method wrappers; the
 * retry, timeout, API-key single-flight and URL hardening logic lives here.
 */
import { fields, splitRequestInput } from "../../sdk-table";
import {
  assertSafeKey,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./guards";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions } from "./params";
import type { Row } from "../../sdk-table";
import { ROWS } from "./rows";

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Raised when the injected API key provider fails; never retried. */
class ApiKeyRefreshError extends Error {
  constructor() {
    super("API key refresh failed");
    this.name = "ApiKeyRefreshError";
  }
}

const ROW_BY_ID: ReadonlyMap<string, Row> = new Map(ROWS.map((row) => [row.n, row]));

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Sleep that rejects as soon as the caller's signal aborts. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function encodeBasic(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function safeResponseBody(parsed: unknown): unknown {
  if (parsed !== null && typeof parsed === "object") {
    try {
      assertSafePayload(parsed);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "invalid payload";
      throw new ApiError(`Unsafe response payload: ${reason}`, 0, undefined);
    }
  }
  return parsed;
}

/** Base class holding every non-domain concern of the SDK client. */
export class KitClient {
  readonly baseUrl: string;
  private readonly shortName: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyProvider: (() => Promise<string>) | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedApiKey: string | undefined;
  private apiKeyRefresh: Promise<string> | null = null;
  private apiKeyGeneration = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsedBase = new URL(this.baseUrl);
    if (parsedBase.username !== "" || parsedBase.password !== "") {
      throw new Error("baseUrl must not embed credentials");
    }
    this.shortName = options.shortName ?? "";
    this.apiKey = options.apiKey;
    this.apiKeyProvider = options.apiKeyProvider;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, filling path parameters. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must be absolute: ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams)) {
      assertSafeKey(key);
      resolved = resolved.split(`{${key}}`).join(sanitizePathParam(value));
    }
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith("/v2/tier1/")) {
      throw new Error("URL path escaped the API prefix (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The client short-name used for `{shortName}` path parameters. */
  get clientShortName(): string {
    return this.shortName;
  }

  /** Discard the cached lazily-refreshed API key. */
  invalidateApiKey(): void {
    this.apiKeyGeneration += 1;
    this.cachedApiKey = undefined;
    this.apiKeyRefresh = null;
  }

  /**
   * Invoke one operation of the endpoint table by its operation id. Path
   * parameters and query parameters are split from one flat input object.
   */
  callOperation<T>(
    operationId: string,
    input: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROW_BY_ID.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const split = splitRequestInput(input, fields(row));
    return this.request<T>(row.m, row.p, split.query, split.pathParams as Record<string, string>, options);
  }

  /**
   * Resolve the API key, sharing one in-flight refresh between concurrent
   * callers so a token refresh race can never fire the provider twice. A
   * refresh that was invalidated mid-flight can never repopulate the cache.
   */
  private async resolveApiKey(): Promise<string | undefined> {
    if (this.apiKey !== undefined) {
      return this.apiKey;
    }
    if (this.cachedApiKey !== undefined) {
      return this.cachedApiKey;
    }
    const provider = this.apiKeyProvider;
    if (provider === undefined) {
      return undefined;
    }
    if (this.apiKeyRefresh === null) {
      const generation = this.apiKeyGeneration;
      this.apiKeyRefresh = provider().then(
        (key) => {
          if (generation === this.apiKeyGeneration) {
            this.cachedApiKey = key;
            this.apiKeyRefresh = null;
          }
          return key;
        },
        () => {
          if (generation === this.apiKeyGeneration) {
            this.apiKeyRefresh = null;
          }
          throw new ApiKeyRefreshError();
        }
      );
    }
    return this.apiKeyRefresh;
  }

  private buildHeaders(apiKey: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (apiKey !== undefined) {
      headers.set("ApiKey", sanitizeHeaderValue(apiKey));
    }
    if (this.basicAuth !== undefined) {
      const authorization = sanitizeHeaderValue(
        encodeBasic(this.basicAuth.username, this.basicAuth.password)
      );
      headers.set("Authorization", authorization);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
      }
      const retryAt = Date.parse(header);
      if (Number.isFinite(retryAt)) {
        return Math.min(Math.max(retryAt - Date.now(), 0), MAX_RETRY_DELAY_MS);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const resolvedPathParams: Record<string, string> = { shortName: this.shortName, ...pathParams };
    const url = this.buildUrl(path, resolvedPathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(await this.resolveApiKey());
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return safeResponseBody(parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof ApiKeyRefreshError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}
