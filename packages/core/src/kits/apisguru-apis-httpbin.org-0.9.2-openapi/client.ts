import { AbortError, ApiError, TimeoutError } from "./errors";
import { assertNoTraversal, assertSafeHeader, redact, safeEntries } from "./guards";
import { backoffDelay, decodeBody, parseRetryAfter, readText, sleep } from "./transport";
import type { ClientOptions, FetchLike, Json, Query, RequestOptions } from "./types";

const DEFAULT_BASE_URL = "https://httpbin.org";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Typed client for the httpbin.org HTTP testing service. */
export class HttpbinClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxBodyBytes: number;
  private readonly maxDepth: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    let origin = "";
    try {
      const parsed = new URL(this.baseUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        origin = parsed.origin;
      }
    } catch {
      origin = "";
    }
    this.origin = origin;
    this.defaultHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;
    this.maxDepth = options.maxDepth ?? 64;
  }

  /** Build a same-origin URL for a known endpoint path, blocking SSRF escapes. */
  buildUrl(path: string, query?: Query): URL {
    assertNoTraversal(path);
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL blocked");
    }
    if (this.origin === "" || url.origin !== this.origin || url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertNoTraversal(url.pathname);
    for (const [key, value] of safeEntries(query as Record<string, unknown> | undefined)) {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    }
    return url;
  }

  /** Delay before retry `attempt` for a response, honouring a bounded `Retry-After`. */
  private retryDelay(response: Response | null, attempt: number): number {
    if (response !== null) {
      const retryAfter = parseRetryAfter(response.headers.get("Retry-After"), this.maxRetryAfterMs);
      if (retryAfter !== null) return retryAfter;
    }
    return backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs);
  }

  /** One network attempt bounded by the per-attempt timeout and caller signal. */
  private async attempt(url: URL, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> {
    if (signal?.aborted === true) throw new AbortError();
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    if (signal !== undefined) {
      signal.addEventListener("abort", forwardAbort, { once: true });
    }
    try {
      return await this.fetchFn(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (timedOut) throw new TimeoutError(this.timeoutMs);
      if (controller.signal.aborted) throw new AbortError();
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /** Low-level request helper shared by every endpoint method. */
  async request<T = Json>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const headers = new Headers();
    for (const [key, value] of safeEntries(this.defaultHeaders as Record<string, unknown>)) {
      headers.set(key, assertSafeHeader(key, String(value)));
    }
    for (const [key, value] of safeEntries(options.headers as Record<string, unknown> | undefined)) {
      headers.set(key, assertSafeHeader(key, String(value)));
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      if (typeof options.body === "string") {
        payload = options.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
    }
    const init: RequestInit = {
      method,
      headers,
      body: payload,
      redirect: options.redirect ?? "follow",
    };

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      let response: Response;
      try {
        response = await this.attempt(url, init, options.signal);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const retryable = lastError instanceof TimeoutError || !(lastError instanceof AbortError);
        if (!retryable || attempt >= this.maxRetries) throw lastError;
        await sleep(this.retryDelay(null, attempt));
        continue;
      }

      if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
        if (response.body !== null) await response.body.cancel().catch(() => undefined);
        await sleep(this.retryDelay(response, attempt));
        continue;
      }

      const observedRedirect = options.redirect === "manual" && response.status >= 300 && response.status < 400;
      if (!response.ok && !observedRedirect) {
        const body = redact(await readText(response));
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
      }

      return (await decodeBody(response, options.as ?? "auto", this.maxBodyBytes, this.maxDepth)) as T;
    }
    throw lastError ?? new Error(`Request failed for ${method} ${path}`);
  }
}
