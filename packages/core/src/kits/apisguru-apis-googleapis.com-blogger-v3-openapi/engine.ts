/**
 * The Blogger SDK client: URL building, OAuth single-flight and retrying
 * dispatch over the compact route table.
 */
import { assertNotAborted } from "./abort";
import {
  ApiError,
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  parseBody,
  retryDelay,
  safeError,
  safeHeader,
  sleep,
  type ClientOptions,
  type FetchLike,
  type QueryValue,
  type RequestOptions,
} from "./helpers";
import { ROUTES } from "./routes";
import type { BloggerSdk } from "./sdk-types";
import {
  describeErrorBody,
  isDangerousKey,
  redactError,
  sanitizeHeaderValue,
  sanitizePathParam,
  serializeBody,
  type PathValue,
} from "./security";

/** Query value accepted by {@link BloggerClient.buildUrl}. */
export type UrlQueryValue = QueryValue | readonly string[];

/** Generated method signature for one table-driven route. */
type Caller = (params: object, second?: unknown, third?: RequestOptions) => Promise<unknown>;

/** Typed client for the Blogger API v3. */
export class BloggerClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, Caller>;
    for (const [method, path, , name, takesBody] of ROUTES) {
      self[name] = takesBody
        ? (params, body, callOptions) => this.call(method, path, params, callOptions ?? {}, body)
        : (params, callOptions) =>
            this.call(method, path, params, (callOptions ?? {}) as RequestOptions);
    }
  }

  /**
   * Resolve the bearer token, de-duplicating concurrent refreshes so a burst of
   * parallel requests performs exactly one refresh (OAuth refresh mutex).
   */
  private async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (!this.pendingToken) {
      this.pendingToken = this.tokenProvider().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /**
   * Resolve the token exactly once per dispatch. A failing provider is a hard
   * error: retrying it would turn one refresh failure into a refresh storm.
   */
  private async acquireToken(): Promise<string | undefined> {
    try {
      return await this.resolveToken();
    } catch (error) {
      throw redactError(error);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, UrlQueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Embedded credentials are not allowed in the base URL");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (
      url.origin !== base.origin ||
      !url.pathname.startsWith(`${basePath}${relative.split("?")[0]}`)
    ) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, sanitizeHeaderValue(String(item)));
        }
      } else {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /**
   * Dispatch one route: path parameters are read straight from the route
   * template, every other parameter becomes a query string value.
   */
  private call<T>(
    method: string,
    path: string,
    params: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const pathParams: Record<string, PathValue> = {};
    const query: Record<string, UrlQueryValue> = {};
    for (const [key, value] of Object.entries(params) as [string, UrlQueryValue][]) {
      if (path.includes(`{${key}}`)) {
        pathParams[key] = value as PathValue;
      } else {
        query[key === "xgafv" ? "$.xgafv" : key] = value;
      }
    }
    return this.op<T>(method, path, pathParams, query, body, options);
  }

  private async op<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, UrlQueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(...safeHeader(key, value));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    const token = await this.acquireToken();
    if (token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const live = assertNotAborted(options.signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (live) {
        options.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        const message = redactError(
          new Error(`HTTP ${response.status} for ${method} ${path}: ${describeErrorBody(parsed)}`)
        ).message;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw safeError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw safeError(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** The client type including every generated shortcut method. */
export interface BloggerClient extends BloggerSdk {}

/** Convenience factory mirroring `new BloggerClient(options)`. */
export function createClient(options: ClientOptions = {}): BloggerClient {
  return new BloggerClient(options);
}
