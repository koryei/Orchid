/**
 * Request pipeline and generated operation methods of the Azure Network
 * Watcher SDK.
 *
 * The endpoint table and the typed method surface live in `./client-head`;
 * this module implements one hardened request path that every operation of
 * that table shares: URL building with an origin lock, header validation,
 * a single-flight token refresh, payload scrubbing, a bounded response parse
 * and an abort-aware retry loop.
 */
import { ApiError, type ClientOptions, type RequestOptions } from "./models";
import {
  aborted,
  abortError,
  expandPath,
  headerName,
  headerValue,
  isBadKey,
  parseBody,
  redactSecret,
  retryDelay,
  scrub,
  sleep,
} from "./security";
import { OPS, PATHS, type NetworkWatcherMethods } from "./client-head";
import type { FetchLike, QueryValue } from "./types";

export * from "./types";
export * from "./models";
export * from "./client-head";

/**
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.listNetworkWatchers(subscriptionId);
 */
export class NetworkWatcherClient {
  /** API root used for every request. */
  readonly baseUrl: string;
  /** `api-version` query value sent with every request. */
  readonly apiVersion: string;
  /** Static bearer token, if any. */
  private readonly token: string | undefined;
  /** Single-flight token supplier, if any. */
  private readonly provider: (() => string | Promise<string>) | undefined;
  /** Extra headers merged into every request. */
  private readonly extra: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds. */
  private readonly timeout: number;
  /** Retry budget per request. */
  private readonly retries: number;
  /** Base backoff delay in milliseconds. */
  private readonly delay: number;
  /** Fetch implementation. */
  private readonly send: FetchLike;
  /** In-flight token refresh shared by every concurrent request. */
  private pending: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-09-01";
    this.token = options.token;
    this.provider = options.tokenProvider;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.send = options.fetch ?? fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.username.length > 0 || origin.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        if (isBadKey(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        url.searchParams.set(headerValue(key), headerValue(String(value)));
      }
    }
    return url;
  }

  /** Resolve the OAuth bearer token with single-flight refresh (no concurrent races). */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token === undefined ? undefined : headerValue(this.token);
    }
    if (this.pending === null) {
      const provider = this.provider;
      this.pending = Promise.resolve()
        .then(() => provider())
        .then(headerValue)
        .catch((error: unknown) => {
          this.pending = null;
          const reason = error instanceof Error ? error.message : "unknown error";
          throw new Error(`Token acquisition failed: ${redactSecret(reason)}`);
        });
    }
    return this.pending;
  }

  /** Execute one OpenAPI operation and return its decoded response payload. */
  async invoke(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(scrub(body, true));

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      if (aborted(signal)) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const token = await this.resolveToken();
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.extra)) {
          headers[headerName(key)] = headerValue(value);
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }
        if (token !== undefined) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await this.send(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        const status = response.status;
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.retries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.delay), signal);
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError || aborted(signal)) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1), signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** One generated endpoint method. */
type OperationFn = (this: NetworkWatcherClient, ...args: unknown[]) => Promise<unknown>;

/** Generate one bound method per OpenAPI operation from the shared table. */
function makeOperations(): Record<string, OperationFn> {
  const operations: Record<string, OperationFn> = {};
  OPS.forEach(([method, , name, scope, , hasBody], index) => {
    operations[name] = async function (this: NetworkWatcherClient, ...args: unknown[]): Promise<unknown> {
      const options = args[scope + (hasBody === 1 ? 2 : 1)] as RequestOptions | undefined;
      return this.invoke(
        method,
        expandPath(PATHS[index] ?? "", args),
        hasBody === 1 ? args[scope + 1] : undefined,
        options?.signal
      );
    };
  });
  return operations;
}

Object.assign(NetworkWatcherClient.prototype, makeOperations());

/** Typed surface of the generated endpoint methods. */
export interface NetworkWatcherClient extends NetworkWatcherMethods {}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
