/**
 * Zero-dependency TypeScript SDK for the Google Calendar API v3
 * (`apisguru-apis-googleapis.com-calendar-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The whole API surface comes from the compact route table in `./routes`, and
 * every operation is exposed both as a named shortcut method and through
 * {@link CalendarClient.invoke}.
 */
import { redactSecrets, stripUnsafeKeys } from "./security";
import { OPERATION_IDS, ROUTE_BY_ID, pathParams, type Route } from "./routes";
import {
  ApiError,
  BASE,
  LIMIT,
  RETRYABLE,
  appendQuery,
  fillPath,
  parseBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sleep,
} from "./helpers";
import { queryOf, readLimitedBody } from "./engine-parts";
import type { QueryValue, RequestOptions } from "./params";
import type { CalendarSdk } from "./sdk-types";

export type { OperationMethod } from "./sdk-types";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link CalendarClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/**
 * Typed client for the Google Calendar API v3.
 *
 * @example
 * const client = new CalendarClient({ headers: { Authorization: "Bearer <token>" } });
 * const events = await client.eventsList("primary", { maxResults: 10 });
 */
export class CalendarClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Route of an operation id. */
  route(operationId: string): Route | undefined {
    return ROUTE_BY_ID[operationId];
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /**
   * Dispatch one operation by id.
   *
   * Arguments are positional: path parameters first (in template order), then
   * the JSON request body for body-carrying operations, then the parameter bag
   * (query parameters), then the per-call {@link RequestOptions}.
   */
  invoke<T = unknown>(operationId: string, ...args: unknown[]): Promise<T> {
    const route = ROUTE_BY_ID[operationId];
    if (!route) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    let index = pathParams(route.path).length;
    const pathValues = args.slice(0, index) as string[];
    const body = route.body ? args[index++] : undefined;
    const params = (args[index] ?? {}) as Record<string, unknown>;
    const options = (args[index + 1] ?? {}) as RequestOptions;
    return this.call<T>(route.method, route.path, pathValues, queryOf(params), body, options);
  }

  /**
   * Perform one HTTP request with timeout, retry and abort support.
   *
   * Exposed so callers can reach any endpoint of the API, including ones added
   * upstream after this SDK was generated.
   */
  async call<T = unknown>(
    method: string,
    path: string,
    pathValues: readonly string[] = [],
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, pathValues), query);
    const payload = body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body));
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      } else {
        options.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await readLimitedBody(response, LIMIT);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** The client type including every generated shortcut method. */
export interface CalendarClient extends CalendarSdk {}

for (const operationId of OPERATION_IDS) {
  Object.defineProperty(CalendarClient.prototype, operationId, {
    value: function shortcut(this: CalendarClient, ...args: unknown[]): Promise<unknown> {
      return this.invoke(operationId, ...args);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new CalendarClient(options)`. */
export function createClient(options: ClientOptions = {}): CalendarClient {
  return new CalendarClient(options);
}
