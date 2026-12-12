/**
 * Generic request engine for the Cloud Healthcare SDK: retries, OAuth token
 * refresh coalescing, timeouts, abort relays and secret redaction. Every
 * endpoint is dispatched through {@link TableClient.call}.
 */
import {
  abortError,
  assertSafeJson,
  buildUrl,
  check,
  parseBody,
  parseRetryAfter,
  redact,
  safeKey,
  sleep,
} from "./guards";
import {
  ApiError,
  type ClientConfig,
  type EndpointSpec,
  type FetchLike,
  type HttpMethod,
  type Json,
  type PathParams,
  type RefreshContext,
  type RequestOptions,
  type TokenRefresher,
} from "./types";

export * from "./types";
export { assertSafeJson, buildUrl, parseRetryAfter } from "./guards";

const RETRYABLE = [429, 500, 502, 503, 504];

/**
 * Table-driven client: all behaviour is generic over the endpoint table, so
 * one class serves every operation of the API.
 */
export class TableClient {
  readonly baseUrl: string;
  readonly endpoints: readonly EndpointSpec[];
  private readonly impl: FetchLike;
  private readonly headers: { readonly [k: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly refresher: TokenRefresher | undefined;
  private token: string | undefined;
  private pending: Promise<string> | null = null;

  constructor(endpoints: readonly EndpointSpec[], config: ClientConfig = {}, baseUrl = "") {
    this.endpoints = endpoints;
    this.baseUrl = config.baseUrl ?? baseUrl;
    this.impl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 3e4;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.maxDelayMs = config.maxDelayMs ?? 2e3;
    this.refresher = config.refreshToken;
    this.token = config.token === undefined ? undefined : check(config.token);
    const merged: { [k: string]: string } = { Accept: "application/json" };
    const extra = config.apiKey ? { "X-Goog-Api-Key": config.apiKey } : {};
    for (const [k, v] of Object.entries({ ...config.headers, ...extra })) merged[safeKey(k)] = check(v);
    this.headers = merged;
  }

  /** The access token currently used for requests, if any. */
  get accessToken(): string | undefined {
    return this.token;
  }

  /** Refreshes the access token at most once for all concurrent callers. */
  private refresh(context: RefreshContext): Promise<string> {
    if (this.pending) return this.pending;
    const refresher = this.refresher;
    if (!refresher) return Promise.reject(new Error("No token refresher configured"));
    let pending: Promise<string> | null = null;
    pending = Promise.resolve()
      .then(() => refresher(context))
      .then((next) => {
        if (!next) throw new Error("Token refresher returned an empty token");
        this.token = check(next);
        return next;
      })
      .finally(() => {
        if (this.pending === pending) this.pending = null;
      });
    this.pending = pending;
    return pending;
  }

  private delay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter);
    if (parsed !== null) return Math.min(parsed, this.maxDelayMs);
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query).toString();
    const signal = options?.signal;
    const used = this.token;
    let refreshed = false;
    let attempt = 0;
    for (;;) {
      if (signal?.aborted) throw abortError();
      const headers = new Headers(this.headers);
      if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
      for (const [k, v] of Object.entries(options?.headers ?? {})) headers.set(safeKey(k), check(v));
      let body: string | undefined;
      if (options?.body !== undefined) {
        assertSafeJson(options.body);
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const relay = (): void => controller.abort();
      if (signal?.aborted) controller.abort();
      else signal?.addEventListener("abort", relay, { once: true });
      let ok = false;
      let status = 0;
      let text = "";
      let retryAfter: string | null = null;
      let failure: Error | undefined;
      try {
        const response = await this.impl(url, { method, headers, body, signal: controller.signal });
        ok = response.ok;
        status = response.status;
        text = await response.text();
        retryAfter = response.headers.get("retry-after");
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error));
        if (controller.signal.aborted && !signal?.aborted) {
          const timeout = new Error(`Request timed out after ${this.timeoutMs}ms`);
          timeout.name = "TimeoutError";
          failure = timeout;
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", relay);
      }
      if (failure) {
        const message = failure.message;
        if (signal?.aborted) throw abortError();
        if (attempt >= this.maxRetries) {
          const safe = redact(message, [used, this.token]);
          throw safe === message ? failure : new Error(safe);
        }
        await sleep(this.delay(null, attempt));
        attempt += 1;
        continue;
      }
      if (ok) return parseBody(text) as T;
      if (status === 401 && this.refresher && !refreshed) {
        refreshed = true;
        if (this.token === used || this.token === undefined) {
          await this.refresh({ token: used, status: 401, attempt });
        }
        attempt += 1;
        continue;
      }
      if (RETRYABLE.includes(status) && attempt < this.maxRetries) {
        await sleep(this.delay(retryAfter, attempt));
        attempt += 1;
        continue;
      }
      const parsed = parseBody(text);
      const detail =
        typeof parsed === "object" && parsed !== null && "error" in parsed
          ? JSON.stringify(parsed.error).slice(0, 200)
          : "";
      throw new ApiError(
        redact(`HTTP ${status}${detail ? `: ${detail}` : ""}`, [used, this.token]),
        status,
        parsed as Json
      );
    }
  }

  /** Finds an endpoint by its full operation id. */
  find(operationId: string): EndpointSpec | undefined {
    return this.endpoints.find((candidate) => candidate.operationId === operationId);
  }

  /**
   * Dispatches any declared endpoint by its `operationId`, e.g.
   * `call("healthcare.projects.locations.datasets.list", { parent })`.
   */
  call<T = Json>(operationId: string, pathParams: PathParams = {}, options?: RequestOptions): Promise<T> {
    const endpoint = this.find(operationId);
    if (!endpoint) return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    return this.send<T>(endpoint.method, endpoint.path, pathParams, options);
  }

  /** Builds the endpoint-table lookup used by `findEndpoint`. */
  static lookup(endpoints: readonly EndpointSpec[], method: string, path: string): EndpointSpec | undefined {
    const m = method.toUpperCase();
    return endpoints.find((e) => e.method === m && e.path === path);
  }
}
