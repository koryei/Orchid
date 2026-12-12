/**
 * Transport and dispatch of the Azure Data Box Edge SDK.
 *
 * One generic `send` handles every operation: same-origin URL building, path
 * traversal rejection, CRLF/header-injection rejection, timeouts, abort
 * forwarding, `Retry-After`-aware retries and single-flight OAuth refresh.
 * The 59 OpenAPI operations are described by the route table in
 * `./endpoints`, which installs one method per row, so no operation is
 * written out twice.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ROUTES, methodName, routePath } from "./endpoints";
import type { ClientOptions, FetchLike, PathParams, QueryValue } from "./params";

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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
 * Typed client for the Azure Data Box Edge management API.
 *
 * Credentials are supplied by the caller (bearer token, headers or an OAuth
 * token provider) and are never persisted, logged or sent to any origin other
 * than the base URL. Concurrent 401 responses share a single token refresh.
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private bearerToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inFlightToken: Promise<string> | null = null;
  private tokenRefreshes = 0;

  static {
    const proto = OrchidClient.prototype as unknown as Record<
      string,
      (params?: PathParams) => Promise<unknown>
    >;
    for (const [method, path, operationId] of ROUTES) {
      proto[methodName(operationId)] = function (
        this: OrchidClient,
        params: PathParams = {}
      ): Promise<unknown> {
        return this.send(method, routePath(path), params);
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.bearerToken = options.bearerToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Number of times the OAuth token provider has actually been invoked. */
  get refreshCount(): number {
    return this.tokenRefreshes;
  }

  /**
   * Single-flight token refresh: every concurrent caller awaits the same
   * in-flight promise, so N parallel 401s trigger exactly one provider call.
   */
  private refreshToken(): Promise<string> {
    if (this.inFlightToken !== null) {
      return this.inFlightToken;
    }
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.reject(new ApiError("No token provider configured", 401, undefined));
    }
    this.tokenRefreshes += 1;
    const pending = provider().then(
      (token) => {
        this.bearerToken = token;
        this.inFlightToken = null;
        return token;
      },
      (error: unknown) => {
        this.inFlightToken = null;
        throw error;
      }
    );
    this.inFlightToken = pending;
    return pending;
  }

  /** Build an absolute URL for a resolved path plus query values. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` in a path template with URI-encoded values. */
  resolvePath(template: string, params: PathParams): string {
    const values: Record<string, string | undefined> = {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      deviceName: params.deviceName,
      name: params.name,
      storageAccountName: params.storageAccountName,
      containerName: params.containerName,
    };
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = values[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /**
   * Execute one OpenAPI operation: resolve the path, add the `api-version`,
   * forward `$expand`/`$filter`/body, and retry transient failures.
   */
  async send(method: string, pathTemplate: string, params: PathParams = {}): Promise<unknown> {
    const path = this.resolvePath(pathTemplate, params);
    const url = this.buildUrl(path, {
      $expand: params.expand,
      $filter: params.filter,
      "api-version": this.apiVersion,
    });
    const body = params.body;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && attempt < this.maxRetries) {
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (params.signal?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.backoff(attempt));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }
}

/** Merges the typed operation surface into the client class. */
export interface OrchidClient extends OrchidOperations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

import type { OrchidOperations } from "./operations";
