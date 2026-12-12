/**
 * Retrying, redacting HTTP engine for the Google Play EMM SDK. Holds the
 * single-flight credential cache, bounded retries with `Retry-After`, and the
 * SSRF-checked URL builder so the package only declares its endpoint table.
 */
import {
  ApiError,
  assertSafeJson,
  fillPath,
  hasControlChars,
  hasDotSegment,
  parseBody,
  redactError,
  redactText,
  redactValue,
  safeQueryEntries,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  secretList,
  sleep,
  type CallArgs,
  type ClientOptions,
  type FetchLike,
  type JsonObject,
  type QueryParams,
  type RequestBody,
  type RequestOptions,
} from "./http-guards";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Default API root of the Google Play EMM API. */
export const DEFAULT_BASE_URL = "https://androidenterprise.googleapis.com";

/** Options for {@link RequestEngine}. */
export type RequestEngineOptions = ClientOptions & { baseUrl: string };

/**
 * One reusable client core: URL building, credential single-flight, bounded
 * retries and credential-safe error reporting.
 */
export class RequestEngine {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyDepth: number;
  private readonly maxBodyNodes: number;
  private readonly maxBodyBytes: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: RequestEngineOptions) {
    const rawBase = options.baseUrl;
    const parsed = new URL(rawBase);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    this.baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    this.origin = parsed.origin;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.tokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0 ? (options.timeoutMs as number) : 15_000;
    this.maxRetries = Math.max(0, Math.min(Math.trunc(options.maxRetries ?? 2), 5));
    this.baseDelayMs = Math.max(0, Math.min(options.baseDelayMs ?? 50, 5_000));
    this.maxBodyDepth = Math.max(1, Math.trunc(options.maxBodyDepth ?? 32));
    this.maxBodyNodes = Math.max(1, Math.trunc(options.maxBodyNodes ?? 20_000));
    this.maxBodyBytes = Math.max(1, Math.trunc(options.maxBodyBytes ?? 1_048_576));
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    if (hasControlChars(path)) {
      throw new Error("Invalid control character in request path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials (SSRF blocked)");
    }
    if (hasDotSegment(url.pathname)) {
      throw new Error("Path traversal blocked in request path");
    }
    for (const [key, value] of safeQueryEntries(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Execute any endpoint by HTTP method and path template. */
  async call<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const upper = method.toUpperCase();
    if (!HTTP_METHODS.has(upper)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const query: QueryParams = Object.create(null) as QueryParams;
    for (const [key, value] of safeQueryEntries(args.query)) {
      query[key] = value;
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    if (args.body !== undefined) {
      assertSafeJson(args.body, this.maxBodyDepth, this.maxBodyNodes);
    }
    return this.request<T>(upper, fillPath(path, args.pathParams), query, args.body, args.options ?? {});
  }

  /** Single-flight credential resolution shared by all concurrent requests. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshPromise === undefined) {
      this.refreshPromise = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.refreshPromise = undefined;
        });
    }
    return this.refreshPromise;
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body: RequestBody,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.currentToken();
    const secrets = secretList(token, this.accessToken, this.apiKey, this.cachedToken);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (options.signal?.aborted === true) {
          throw new Error("Request aborted");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          if (Buffer.byteLength(payload, "utf8") > this.maxBodyBytes) {
            throw new Error("JSON body exceeds maximum serialized size");
          }
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > this.maxBodyBytes) {
          throw new ApiError("Response body exceeds maximum size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactText(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = redactError(error, secrets);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new RequestEngine({ baseUrl, ...options })`. */
export function createEngine(options: ClientOptions = {}): RequestEngine {
  return new RequestEngine({ ...options, baseUrl: options.baseUrl ?? DEFAULT_BASE_URL });
}

export type { JsonObject };
