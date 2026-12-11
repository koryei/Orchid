/**
 * Generic, table-driven HTTP client shared by every route-table SDK.
 *
 * A package declares one row per OpenAPI operation and this client installs a
 * method per row, expands `{placeholders}`, appends query parameters, applies
 * auth headers and retries throttled or transient responses with backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ApiError, backoffDelay, isRetryableStatus, sleep } from "./index";

/** Minimal fetch signature accepted by {@link RouteClient}. */
export type RouteFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type RouteQueryValue = string | number | boolean | null | undefined;

/** Query bag accepted by a route method. */
export type RouteQueryParams = Record<string, RouteQueryValue | readonly string[]>;

/** One OpenAPI operation of a route table. */
export interface RouteRow {
  /** HTTP method, e.g. `GET`. */
  readonly method: string;
  /** Path template with `{placeholder}` segments. */
  readonly template: string;
  /** OpenAPI operation id. */
  readonly operationId: string;
  /** camelCase method name installed on the client. */
  readonly name: string;
  /** True when the operation accepts a JSON request body. */
  readonly hasBody: boolean;
}

/** Per-call options accepted by every route method. */
export interface RouteRequestOptions {
  signal?: AbortSignal;
}

/** Configuration shared by every route-table client. */
export interface RouteClientOptions {
  baseUrl: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: RouteFetch;
}

/** Runtime shape of one table-driven method. */
export type RouteDispatch = (...args: unknown[]) => Promise<unknown>;

/**
 * Path parameters are substituted through `encodeURIComponent`, and an absent
 * or empty value is a caller error rather than a silent `/undefined` segment.
 */
export function expandRoutePath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Parses a response body. An empty body is `undefined`; a body that is not
 * JSON is returned verbatim unless the response was successful, in which case
 * it is a protocol violation.
 */
export function parseRouteBody(text: string, ok: boolean): unknown {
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

/** Drops empty values and joins array values into comma separated lists. */
export function normalizeRouteQuery(params: RouteQueryParams): Record<string, RouteQueryValue> {
  const out: Record<string, RouteQueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      if (value.length > 0) {
        out[key] = value.join(",");
      }
    } else if (value !== undefined && value !== null && value !== "") {
      out[key] = value as RouteQueryValue;
    }
  }
  return out;
}

function sanitize(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Origin-locked, retrying HTTP client for a route table.
 *
 * Retries apply to 429/502/503/504 responses (honouring `Retry-After`) and to
 * network failures, up to `maxRetries` times.
 */
export class RouteClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: RouteFetch;

  constructor(options: RouteClientOptions, routes: readonly RouteRow[]) {
    this.baseUrl = options.baseUrl;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, RouteDispatch>;
    for (const row of routes) {
      self[row.name] = (...args: unknown[]) => this.dispatch(row, args);
    }
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, RouteQueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Splits positional arguments into path values, body, query params and options. */
  private dispatch(row: RouteRow, args: unknown[]): Promise<unknown> {
    const values: Record<string, string> = {};
    let index = 0;
    for (const token of row.template.match(/\{[^}]+\}/g) ?? []) {
      values[token.slice(1, -1)] = args[index] as string;
      index += 1;
    }
    const body = row.hasBody ? args[index++] : undefined;
    const params = (args[index++] ?? {}) as RouteQueryParams;
    const options = (args[index] ?? {}) as RouteRequestOptions;
    return this.call(row.method, row.template, values, normalizeRouteQuery(params), body, options);
  }

  private async call(
    method: string,
    template: string,
    values: Record<string, string>,
    query: Record<string, RouteQueryValue>,
    body: unknown,
    options: RouteRequestOptions
  ): Promise<unknown> {
    const path = expandRoutePath(template, values);
    const finalQuery: Record<string, RouteQueryValue> = { ...query };
    if (this.apiKey !== undefined && finalQuery.key === undefined) {
      finalQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, finalQuery).toString();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseRouteBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}
